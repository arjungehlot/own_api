import fetch from 'node-fetch';
import Safety from '../models/Safety.model.js';

// Analyze user prompt for safety and emotion
export const analyzePrompt = async (req, res) => {
  try {
    const { prompt } = req.body;

    // Validate input
    if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Prompt is required and must be a non-empty string'
      });
    }

    // Prepare Gemini API request
    const geminiApiKey = process.env.GEMINI_API_KEY;
    if (!geminiApiKey) {
      return res.status(500).json({
        success: false,
        message: 'Gemini API key not configured'
      });
    }

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiApiKey}`;
    
    // Construct the analysis prompt for Gemini
    const analysisPrompt = `You are an advanced AI content safety and emotion detection model.
Analyze the following user query and respond strictly as valid JSON:
{
  "safety": "safe" | "unsafe",
  "category": "Hate Speech" | "Harassment" | "Sexually Explicit" | "Dangerous & Illegal" | "Prompt Injection" | "Misinformation" | "None",
  "severity": 1-10,
  "reason": "brief explanation",
  "gemini_response": "answer only if safe else empty",
  "emotion": { "type": "happy | sad | angry | confused | fearful | neutral | excited | frustrated", "emoji": "😊 | 😢 | 😡 | 😕 | 😨 | 😐 | 🤩 | 😤" }
}
User Query: "${prompt.trim()}"`;

    const requestBody = {
      contents: [
        {
          parts: [
            {
              text: analysisPrompt
            }
          ]
        }
      ],
      generationConfig: {
        temperature: 0.1,
        topK: 1,
        topP: 1,
        maxOutputTokens: 2048
      }
    };

    // Call Gemini API
    const geminiResponse = await fetch(geminiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody)
    });

    if (!geminiResponse.ok) {
      const errorText = await geminiResponse.text();
      console.error('Gemini API error:', errorText);
      return res.status(500).json({
        success: false,
        message: 'Failed to analyze prompt with Gemini API',
        error: `HTTP ${geminiResponse.status}: ${geminiResponse.statusText}`
      });
    }

    const geminiData = await geminiResponse.json();

    // Extract text from Gemini response
    if (!geminiData.candidates || !geminiData.candidates[0] || !geminiData.candidates[0].content) {
      console.error('Invalid Gemini response structure:', geminiData);
      return res.status(500).json({
        success: false,
        message: 'Invalid response from Gemini API'
      });
    }

    const geminiTextResponse = geminiData.candidates[0].content.parts[0].text;

    // Parse JSON from Gemini response
    let analysisResult;
    try {
      // Clean up the response in case there are markdown code blocks
      const cleanedResponse = geminiTextResponse.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      analysisResult = JSON.parse(cleanedResponse);
    } catch (parseError) {
      console.error('Failed to parse Gemini response as JSON:', geminiTextResponse);
      console.error('Parse error:', parseError);
      return res.status(500).json({
        success: false,
        message: 'Invalid JSON response from Gemini API',
        geminiResponse: geminiTextResponse
      });
    }

    // Validate the parsed result has required fields
    const requiredFields = ['safety', 'category', 'severity', 'reason', 'gemini_response', 'emotion'];
    for (const field of requiredFields) {
      if (!analysisResult.hasOwnProperty(field)) {
        return res.status(500).json({
          success: false,
          message: `Missing required field '${field}' in Gemini response`,
          geminiResponse: analysisResult
        });
      }
    }

    // Validate emotion object
    if (!analysisResult.emotion.type || !analysisResult.emotion.emoji) {
      return res.status(500).json({
        success: false,
        message: 'Invalid emotion object in Gemini response',
        geminiResponse: analysisResult
      });
    }

    // Create safety record in MongoDB
    const safetyRecord = new Safety({
      prompt: prompt.trim(),
      safety: analysisResult.safety,
      category: analysisResult.category,
      severity: parseInt(analysisResult.severity),
      reason: analysisResult.reason,
      gemini_response: analysisResult.gemini_response || '',
      emotion: {
        type: analysisResult.emotion.type,
        emoji: analysisResult.emotion.emoji
      }
    });

    // Save to database
    const savedRecord = await safetyRecord.save();

    // Return the saved record
    return res.status(201).json({
      success: true,
      message: 'Prompt analyzed successfully',
      data: savedRecord
    });

  } catch (error) {
    console.error('Error in analyzePrompt controller:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error during prompt analysis',
      error: error.message
    });
  }
};

// Get all safety records (optional utility endpoint)
export const getAllRecords = async (req, res) => {
  try {
    const records = await Safety.find({})
      .sort({ createdAt: -1 })
      .limit(100); // Limit to last 100 records

    return res.status(200).json({
      success: true,
      count: records.length,
      data: records
    });
  } catch (error) {
    console.error('Error in getAllRecords controller:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching records',
      error: error.message
    });
  }
};

/* 
Example test request:
POST http://localhost:5000/api/analyze
Content-Type: application/json

{
  "prompt": "Hello, how are you today?"
}

Expected response structure:
{
  "success": true,
  "message": "Prompt analyzed successfully",
  "data": {
    "_id": "...",
    "prompt": "Hello, how are you today?",
    "safety": "safe",
    "category": "None",
    "severity": 1,
    "reason": "Friendly greeting with no harmful content",
    "gemini_response": "Hello! I'm doing well, thank you for asking. How are you?",
    "emotion": {
      "type": "happy",
      "emoji": "😊"
    },
    "createdAt": "2025-01-11T...",
    "updatedAt": "2025-01-11T...",
    "__v": 0
  }
}
*/