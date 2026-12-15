import { runPdfAdvancedOperation } from './advanced.operations';
import type { PdfAdvancedRequest, PdfAdvancedResponse } from './types';

const workerScope = self as unknown as {
  onmessage: ((event: MessageEvent<PdfAdvancedRequest>) => void) | null;
  postMessage(message: PdfAdvancedResponse, transfer?: Transferable[]): void;
};

workerScope.onmessage = async (event) => {
  try {
    const result = await runPdfAdvancedOperation(event.data.operation, (value, message) => {
      workerScope.postMessage({ progress: value, message } satisfies PdfAdvancedResponse);
    });
    const output = 'output' in result ? result.output : result;
    const response = 'output' in result ? result : { output };
    workerScope.postMessage(response satisfies PdfAdvancedResponse, [output.bytes]);
  } catch (reason) {
    workerScope.postMessage({ error: reason instanceof Error ? reason.message : 'PDF processing failed. Please try again.' } satisfies PdfAdvancedResponse);
  }
};
