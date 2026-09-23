declare module "pdf-parse/lib/pdf-parse.js" {
  type PdfResult = {
    numpages: number;
    numrender: number;
    text: string;
    version: string;
    info?: unknown;
    metadata?: unknown;
  };

  export default function pdf(data: Buffer, options?: { max?: number }): Promise<PdfResult>;
}

