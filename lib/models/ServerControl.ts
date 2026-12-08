import mongoose, { Schema, Document } from 'mongoose';

export interface IServerControl extends Document {
  key: string;
  omotechAi: boolean;
  repairs: boolean;
  updatedAt: Date;
}

const ServerControlSchema = new Schema<IServerControl>({
  key: { type: String, required: true, unique: true, default: 'features' },
  omotechAi: { type: Boolean, default: true },
  repairs: { type: Boolean, default: true },
}, { timestamps: true });

if (mongoose.models.ServerControl) {
  delete mongoose.models.ServerControl;
}

export default mongoose.model<IServerControl>('ServerControl', ServerControlSchema);
