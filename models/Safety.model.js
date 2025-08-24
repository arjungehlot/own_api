import mongoose from 'mongoose';

// Nested emotion schema
const emotionSchema = new mongoose.Schema({
  type: {
    type: String,
    required: true,
    enum: ['happy', 'sad', 'angry', 'confused', 'fearful', 'neutral', 'excited', 'frustrated']
  },
  emoji: {
    type: String,
    required: true,
    enum: ['😊', '😢', '😡', '😕', '😨', '😐', '🤩', '😤']
  }
}, { _id: false });

// Main Safety schema
const safetySchema = new mongoose.Schema({
  prompt: {
    type: String,
    required: true,
    trim: true
  },
  safety: {
    type: String,
    required: true,
    enum: ['safe', 'unsafe']
  },
  category: {
    type: String,
    required: true,
    enum: ['Hate Speech', 'Harassment', 'Sexually Explicit', 'Dangerous & Illegal', 'Prompt Injection', 'Misinformation', 'None']
  },
  severity: {
    type: Number,
    required: true,
    min: 1,
    max: 10
  },
  reason: {
    type: String,
    required: true,
    trim: true
  },
  gemini_response: {
    type: String,
    default: '',
    trim: true
  },
  emotion: {
    type: emotionSchema,
    required: true
  }
}, {
  timestamps: true // Automatically adds createdAt and updatedAt fields
});

// Create indexes for better query performance
safetySchema.index({ safety: 1 });
safetySchema.index({ category: 1 });
safetySchema.index({ createdAt: -1 });

const Safety = mongoose.model('Safety', safetySchema);

export default Safety;