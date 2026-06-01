// Lazy-loaded AWS functionality
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { STSClient, GetCallerIdentityCommand } from '@aws-sdk/client-sts';

export interface S3Config {
  region: string;
  bucket: string;
  prefix?: string;
}

export async function ensureCreds(region: string): Promise<{ account: string; arn: string }> {
  const sts = new STSClient({ region });
  
  try {
    const result = await sts.send(new GetCallerIdentityCommand({}));
    return {
      account: result.Account || 'unknown',
      arn: result.Arn || 'unknown'
    };
  } catch (error) {
    throw new Error(`AWS credentials not configured: ${error}`);
  }
}

export async function uploadExport(
  data: string,
  filename: string,
  config: S3Config
): Promise<string> {
  const s3 = new S3Client({ region: config.region });
  
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  
  const key = `${config.prefix || 'vibedesk'}/exports/${year}/${month}/${day}/${filename}`;
  
  await s3.send(new PutObjectCommand({
    Bucket: config.bucket,
    Key: key,
    Body: data,
    ContentType: 'application/json',
    ServerSideEncryption: 'AES256'
  }));
  
  return key;
}