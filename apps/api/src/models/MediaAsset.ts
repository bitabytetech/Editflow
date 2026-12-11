import mongoose, { Schema } from 'mongoose';
import type { MediaAsset } from '@editflow/shared-types';

export interface MediaAssetDocument extends MediaAsset {
  userId?: string;
  guestId?: string;
  storedFilename?: string;
}

const MediaAssetSchema = new Schema<MediaAssetDocument>(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, index: true },
    guestId: { type: String, index: true },
    name: { type: String, required: true },
    type: { type: String, required: true, enum: ['video', 'audio', 'image'] },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    durationSec: { type: Number, required: true, default: 0 },
    width: { type: Number },
    height: { type: Number },
    url: { type: String, required: true },
    thumbnailUrl: { type: String },
    waveformPeaks: { type: [Number] },
    localOnly: { type: Boolean },
    storedFilename: { type: String },
    createdAt: { type: String, required: true },
  },
  {
    versionKey: false,
  }
);

export const MediaAssetModel =
  (mongoose.models.MediaAsset as mongoose.Model<MediaAssetDocument>) ||
  mongoose.model<MediaAssetDocument>('MediaAsset', MediaAssetSchema);
