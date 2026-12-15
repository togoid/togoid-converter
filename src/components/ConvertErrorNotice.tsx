const ConvertErrorNotice = () => {
  useSignals();

  return (
    <div role="alert">
      {convertError.value && (
        <div className="convert_error">
          <p className="convert_error__text">{convertError.value}</p>
          <button
            type="button"
            className="convert_error__close"
            aria-label="Close"
            onClick={() => (convertError.value = "")}
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
};

export default ConvertErrorNotice;
