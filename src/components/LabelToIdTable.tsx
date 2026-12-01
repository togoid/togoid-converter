import useSWRImmutable from "swr/immutable";
import axios from "axios";
import copy from "copy-to-clipboard";
import NProgress from "nprogress";

const report = signal<"matched" | "unmatched">("matched");

type Props = {
  pubdictionariesParam: Signal<{
    labelList: string[];
    dictionaries: string;
    tags?: string;
    threshold?: number;
    verbose: boolean;
  }>;
  dataset: Signal<DatasetConfig[number] & { key: string }>;
  executeExamples: (idList: string[], exampleTarget: string) => void;
};

const LabelToIdTable = ({
  pubdictionariesParam,
  dataset,
  executeExamples,
}: Props) => {
  useSignals();

  const lineMode = useSignal<{
    key: "id" | "url";
    value: string;
  }>({
    key: "id",
    value: dataset.value.format?.[0] ?? "",
  });

  const { data: tableData, isLoading } = useSWRImmutable(
    pubdictionariesParam.value,
    async () => {
      NProgress.start();

      if (dataset.value.label_resolver!.sparqlist) {
        const res = await axios.get<{
          [key: string]: {
            label: string;
            identifier: string;
            label_type: string;
            preferred: string;
          }[];
        }>(
          `https://dx.dbcls.jp/togoid/sparqlist/api/${dataset.value.label_resolver!.sparqlist}`,
          {
            params: {
              labels: pubdictionariesParam.value.labelList.join(","),
              label_types: pubdictionariesParam.value.dictionaries,
              taxon: pubdictionariesParam.value.tags,
            },
          },
        );

        const result = pubdictionariesParam.value.labelList.map((label) => {
          const tableBaseData = res.data[label];

          return tableBaseData.map((v) => {
            return {
              label: label,
              type: dataset.value.label_resolver!.label_types!.find(
                (w: any) => w.label_type === v.label_type,
              )?.label,
              symbolOrName: v.preferred,
              score: undefined,
              identifier: v.identifier,
            };
          });
        });

        NProgress.done();
        return result;
      } else {
        const res = await axios.get<{ [key: string]: any[] }>(
          "https://pubdictionaries.org/find_ids.json",
          {
            params: {
              labels: pubdictionariesParam.value.labelList.join("|"),
              dictionaries: pubdictionariesParam.value.dictionaries,
              tags: pubdictionariesParam.value.tags,
              threshold: pubdictionariesParam.value.threshold,
              verbose: pubdictionariesParam.value.verbose,
            },
          },
        );

        const result = await Promise.all(
          pubdictionariesParam.value.labelList.map(async (label) => {
            const tableBaseData = res.data[label];

            const preferredDictionary =
              dataset.value.label_resolver!.dictionaries!.find(
                (v: any) => v.preferred,
              )?.dictionary;

            const synonymIdList = tableBaseData
              .filter((v: any) => v.dictionary !== preferredDictionary)
              .map((v) => v.identifier);

            const res2 = synonymIdList.length
              ? await axios.get<any>(
                  "https://pubdictionaries.org/find_terms.json",
                  {
                    params: {
                      identifiers: synonymIdList.join("|"),
                      dictionaries: preferredDictionary,
                    },
                  },
                )
              : null;

            return tableBaseData.map((v) => {
              return {
                label: label,
                type: dataset.value.label_resolver!.dictionaries!.find(
                  (w: any) => w.dictionary === v.dictionary,
                )?.label,
                symbolOrName:
                  v.dictionary === preferredDictionary
                    ? v.label
                    : Array.isArray(res2?.data[v.identifier])
                      ? res2?.data[v.identifier][0].label
                      : res2?.data[v.identifier].label,
                score: v.score,
                identifier: v.identifier,
              };
            });
          }),
        );

        NProgress.done();
        return result;
      }
    },
  );

  const tableDataMod = useMemo(() => {
    return computed(() => {
      if (!tableData) {
        return [];
      }

      if (report.value === "matched") {
        return tableData.flat();
      } else {
        return tableData.flatMap((v, i) => {
          return v.length
            ? v
            : {
                label: pubdictionariesParam.value.labelList[i],
                type: "Unmatched",
                symbolOrName: "",
                score: "",
                identifier: "",
              };
        });
      }
    });
  }, [tableData]);

  const inputResultId = () => {
    const idList = tableDataMod.value
      .filter((v) => v.identifier)
      .map((v) =>
        joinPrefix(
          v.identifier,
          lineMode.value.key === "id"
            ? lineMode.value
            : {
                key: "id",
                value: dataset.value.format?.[0] ?? "",
              },
        ),
      );

    executeExamples(idList, dataset.value.key);
  };

  const copyClipboard = async () => {
    const table = createExportTable();
    const text = invokeUnparse(table, "tsv");
    copy(text, {
      format: "text/plain",
    });
  };

  const handleExportCsvTsv = async (extension: "csv" | "tsv") => {
    const table = createExportTable();
    exportCsvTsv(table, extension, `result.${extension}`);
  };

  const createExportTable = () => {
    return tableDataMod.value.map((v) => {
      const id = v.identifier ? joinPrefix(v.identifier, lineMode.value) : "";

      if (dataset.value?.label_resolver?.taxonomy) {
        return {
          Input: v.label,
          "Match type": v.type,
          Symbol: v.symbolOrName,
          ID: id,
        };
      } else {
        return {
          Input: v.label,
          "Match type": v.type,
          Name: v.symbolOrName,
          Score: v.score,
          ID: id,
        };
      }
    });
  };

  return (
    <div className="label-to-id-table">
      {(!isLoading || Boolean(tableDataMod.value.length)) && (
        <>
          <div className="buttons">
            <p className="heading">Report</p>
            <div className="radio">
              <input
                id="matched"
                name="matched"
                type="radio"
                className="radio__input"
                style={{ width: "20px", height: "20px" }}
                onChange={() => (report.value = "matched")}
                checked={report.value === "matched"}
              />
              <label htmlFor="matched" className="radio__label">
                Matched labels
              </label>
            </div>
            <div className="radio">
              <input
                id="unmatched"
                name="unmatched"
                type="radio"
                className="radio__input"
                style={{ width: "20px", height: "20px" }}
                onChange={() => (report.value = "unmatched")}
                checked={report.value === "unmatched"}
              />
              <label htmlFor="unmatched" className="radio__label">
                Include unmatched labels
              </label>
            </div>
          </div>
          {Boolean(tableDataMod.value.length) && (
            <>
              <div className="buttons">
                <p className="heading">Action</p>
                <button
                  onClick={() => inputResultId()}
                  className="button search"
                >
                  Convert IDs
                </button>
                <button
                  onClick={() => copyClipboard()}
                  className="button clipboard"
                >
                  Copy to Clipboard
                </button>
                <button
                  className="button"
                  onClick={() => handleExportCsvTsv("csv")}
                >
                  Download as CSV
                </button>
                <button
                  className="button"
                  onClick={() => handleExportCsvTsv("tsv")}
                >
                  Download as TSV
                </button>
              </div>
              <LabelToIdDataSources
                datasetKey={dataset.value.key}
                datasetLabel={dataset.value.label}
              />
              <table className="table">
                <caption className="heading">Showing</caption>
                <thead>
                  <tr>
                    <th>Input</th>
                    <th>Match type</th>
                    {dataset.value?.label_resolver?.taxonomy && <th>Symbol</th>}
                    {dataset.value?.label_resolver?.threshold && (
                      <>
                        <th>Name</th>
                        <th>Score</th>
                      </>
                    )}
                    <th>
                      <div className="id-select">
                        <ResultModalActionTableSelect
                          id="idSelect"
                          value={lineMode.value}
                          tableHead={dataset.value}
                          onChange={(value: TableHead["lineMode"]) =>
                            (lineMode.value = value)
                          }
                        >
                          ID
                        </ResultModalActionTableSelect>
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {tableDataMod.value.map((v, i) => (
                    <tr key={i}>
                      <td>{v.label}</td>
                      <td>{v.type}</td>
                      {dataset.value?.label_resolver?.taxonomy && (
                        <td>{v.symbolOrName}</td>
                      )}
                      {dataset.value?.label_resolver?.threshold && (
                        <>
                          <td>{v.symbolOrName}</td>
                          <td>{v.score}</td>
                        </>
                      )}
                      <td>
                        {v.identifier && (
                          <a
                            href={joinPrefix(
                              v.identifier,
                              lineMode.value.key === "url"
                                ? lineMode.value
                                : {
                                    key: "url",
                                    value: dataset.value.prefix[0].uri,
                                  },
                            )}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {joinPrefix(v.identifier, lineMode.value)}
                          </a>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </>
      )}
    </div>
  );
};

export default LabelToIdTable;
