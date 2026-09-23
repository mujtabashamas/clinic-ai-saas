import { Storage } from "@google-cloud/storage";

declare global {
  var __clinicStorage: Storage | undefined;
}

export function isStorageConfigured() {
  return Boolean(process.env.GCS_BUCKET?.trim());
}

export function getClinicBucket() {
  if (!isStorageConfigured()) throw new Error("GCS_BUCKET is not configured");
  global.__clinicStorage ??= new Storage({ projectId: process.env.GOOGLE_CLOUD_PROJECT });
  return global.__clinicStorage.bucket(process.env.GCS_BUCKET!);
}

export async function checkStorage() {
  if (!isStorageConfigured()) return false;
  await getClinicBucket().getFiles({ maxResults: 1, autoPaginate: false });
  return true;
}
