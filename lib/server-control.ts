import connectDB from '@/lib/mongodb';
import ServerControl from '@/lib/models/ServerControl';

export type ServerFeatures = {
  omotechAi: boolean;
  repairs: boolean;
};

export async function getServerFeatures(): Promise<ServerFeatures> {
  await connectDB();
  const doc = await ServerControl.findOne({ key: 'features' }).lean();
  return {
    omotechAi: doc ? doc.omotechAi !== false : true,
    repairs: doc ? doc.repairs !== false : true,
  };
}

export async function setServerFeatures(patch: Partial<ServerFeatures>) {
  await connectDB();
  const current = await getServerFeatures();
  const next = {
    omotechAi: patch.omotechAi ?? current.omotechAi,
    repairs: patch.repairs ?? current.repairs,
  };
  await ServerControl.findOneAndUpdate(
    { key: 'features' },
    { $set: { key: 'features', ...next } },
    { upsert: true, new: true }
  );
  return next;
}
