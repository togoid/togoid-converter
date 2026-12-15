import axios from "axios";
import NProgress from "nprogress";

const getConvertErrorMessage = (error: unknown) => {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return "The connection was lost before all results arrived, so nothing was saved or copied. Please try again.";
    }
    if (error.response.status === 503) {
      return "The server is busy or temporarily unavailable. Please wait a few minutes and try again.";
    }
    if (error.response.status === 400 && error.response.data?.message) {
      return `The request was not accepted: ${error.response.data.message}`;
    }
  }

  return "The conversion failed, so nothing was saved or copied. Please try again, or reduce the number of IDs.";
};

/**
 * Runs a download or copy with the progress bar, and shows a notice if it fails.
 * Returns whether it succeeded.
 */
export const runWithConvertErrorNotice = async (
  action: () => Promise<void>,
) => {
  convertError.value = "";
  NProgress.start();
  try {
    await action();
    return true;
  } catch (error) {
    console.error(error);
    convertError.value = getConvertErrorMessage(error);
    return false;
  } finally {
    NProgress.done();
  }
};
