import crypto from "crypto";

function encryptionKey(){
  const value=process.env.INTEGRATION_ENCRYPTION_KEY?.trim();
  if(!value)throw new Error("Integration credential encryption is not configured");
  return crypto.createHash("sha256").update(value).digest();
}

export function encryptIntegrationCredentials(value:Record<string,unknown>){
  const iv=crypto.randomBytes(12);const cipher=crypto.createCipheriv("aes-256-gcm",encryptionKey(),iv);
  const encrypted=Buffer.concat([cipher.update(JSON.stringify(value),"utf8"),cipher.final()]);
  return ["v1",iv.toString("base64url"),cipher.getAuthTag().toString("base64url"),encrypted.toString("base64url")].join(".");
}

export function decryptIntegrationCredentials<T=Record<string,unknown>>(encoded:string):T{
  const [version,iv,tag,payload]=encoded.split(".");if(version!=="v1"||!iv||!tag||!payload)throw new Error("Invalid encrypted credentials");
  const decipher=crypto.createDecipheriv("aes-256-gcm",encryptionKey(),Buffer.from(iv,"base64url"));
  decipher.setAuthTag(Buffer.from(tag,"base64url"));
  return JSON.parse(Buffer.concat([decipher.update(Buffer.from(payload,"base64url")),decipher.final()]).toString("utf8")) as T;
}
