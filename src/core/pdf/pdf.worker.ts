import { runPdfOperation } from './operations';
import type { PdfWorkerRequest, PdfWorkerResponse } from './types';

const workerScope = self as unknown as {
  onmessage: ((event: MessageEvent<PdfWorkerRequest>) => void) | null;
  postMessage(message: PdfWorkerResponse, transfer?: Transferable[]): void;
};

workerScope.onmessage = async (event) => {
  try {
    const outputs = await runPdfOperation(event.data.operation, (progress, message) => {
      workerScope.postMessage({ progress, message } satisfies PdfWorkerResponse);
    });
    const transfer = outputs.map((output) => output.bytes);
    workerScope.postMessage({ outputs } satisfies PdfWorkerResponse, transfer);
  } catch (reason) {
    workerScope.postMessage({ error: reason instanceof Error ? reason.message : 'PDF processing failed. Please try again.' } satisfies PdfWorkerResponse);
  }
};
