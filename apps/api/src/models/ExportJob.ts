import mongoose, { Schema } from 'mongoose';
import type { ExportJob } from '@editflow/shared-types';

export interface ExportJobDocument extends ExportJob {
  userId?: string;
  guestId?: string;
}

const ExportJobSchema = new Schema<ExportJobDocument>(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, index: true },
    guestId: { type: String, index: true },
    projectId: { type: String, required: true, index: true },
    settings: {
      type: Schema.Types.Mixed,
      required: true,
    },
    status: {
      type: String,
      required: true,
      enum: ['queued', 'processing', 'completed', 'failed'],
      default: 'queued',
    },
    progress: { type: Number, required: true, default: 0 },
    error: { type: String },
    createdAt: { type: String, required: true },
    completedAt: { type: String },
  },
  {
    versionKey: false,
  }
);

export const ExportJobModel =
  (mongoose.models.ExportJob as mongoose.Model<ExportJobDocument>) ||
  mongoose.model<ExportJobDocument>('ExportJob', ExportJobSchema);
