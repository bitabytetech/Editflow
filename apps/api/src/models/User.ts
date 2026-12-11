import mongoose, { Schema } from 'mongoose';
import type { UserProfile } from '@editflow/shared-types';

export interface UserDocument extends UserProfile {
  passwordHash: string;
}

const UserSchema = new Schema<UserDocument>(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    avatarUrl: { type: String },
    createdAt: { type: String, required: true },
  },
  {
    versionKey: false,
  }
);

export const UserModel =
  (mongoose.models.User as mongoose.Model<UserDocument>) ||
  mongoose.model<UserDocument>('User', UserSchema);
