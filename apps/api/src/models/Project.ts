import mongoose, { Schema } from 'mongoose';
import type { Project } from '@editflow/shared-types';

export interface ProjectDocument extends Project {
  guestId?: string;
}

const ProjectSchema = new Schema<ProjectDocument>(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, index: true },
    guestId: { type: String, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String },
    thumbnailUrl: { type: String },
    resolution: {
      width: { type: Number, required: true },
      height: { type: Number, required: true },
      label: { type: String },
    },
    fps: { type: Number, required: true, enum: [24, 25, 30, 50, 60] },
    backgroundColor: { type: String, required: true, default: '#000000' },
    timeline: {
      type: Schema.Types.Mixed,
      required: true,
    },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  {
    versionKey: false,
  }
);

export const ProjectModel =
  (mongoose.models.Project as mongoose.Model<ProjectDocument>) ||
  mongoose.model<ProjectDocument>('Project', ProjectSchema);
