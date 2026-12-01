import useSWRImmutable from "swr/immutable";

type Props = {
  /** LABEL2ID で選んでいるデータセット */
  datasetKey: string;
  datasetLabel: string;
};

/**
 * LABEL2ID の結果が使ったラベル辞書のバージョンを示す（2026-07-22 の打ち合わせで「同様」とされた分）。
 * togoid-config の version/label2id_version.tsv を参照する
 */
const LabelToIdDataSources = ({ datasetKey, datasetLabel }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const { data: versions, error } = useSWRImmutable(
    isOpen && getVersionEndpoint() ? "label2idVersions" : null,
    fetchLabel2idVersions,
  );

  if (!getVersionEndpoint()) return null;

  return (
    <div className="data_sources">
      <button
        type="button"
        className="data_sources__toggle"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        Data sources
      </button>
      {isOpen && (
        <ul className="data_sources__list">
          <li>
            <strong>{datasetLabel} labels</strong>:{" "}
            {error ? (
              <span className="data_sources__none">Failed to load</span>
            ) : versions ? (
              <DataSourcesVersionText markdown={versions.get(datasetKey)} />
            ) : (
              <span className="data_sources__none">Loading…</span>
            )}
          </li>
        </ul>
      )}
    </div>
  );
};

export default LabelToIdDataSources;
