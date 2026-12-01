import ReactMarkdown from "react-markdown";
import useSWR from "swr";
import useSWRImmutable from "swr/immutable";

type Props = {
  route: Route[];
  /** いまテーブルでラベルやアノテーションを表示しているデータセット */
  annotatedNames: string[];
};

const markdownComponents = {
  a: ({ node, ...props }: any) => (
    <a {...props} target="_blank" rel="noopener noreferrer" />
  ),
  // 1 行の文字列なので、段落の余白を付けない
  p: ({ node, ...props }: any) => <span {...props} />,
};

const VersionText = ({ markdown }: { markdown: string | undefined }) =>
  markdown ? (
    <ReactMarkdown components={markdownComponents}>{markdown}</ReactMarkdown>
  ) : (
    <span className="data_sources__none">No version information</span>
  );

/**
 * 結果テーブルが使っている ID ペアとアノテーションの元データのバージョンを列挙する
 * （2026-07-22 の打ち合わせの「Data sources」ボタン）。
 * アノテーションのバージョンは、開くたびに Grasp から取り直す（2026-11-09 の方針 2）
 */
const ResultModalDataSources = ({ route, annotatedNames }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const { datasetConfig, relationConfig } = useConfig();
  const { annotateConfig } = useAnnotateConfig();

  const hops = route.slice(1).map((v, i) => {
    const src = route[i].name;
    const dst = v.name;
    return { src, dst, key: relationKeyOf(src, dst, relationConfig) };
  });
  const versionedNames = datasetsWithAnnotationVersion(
    annotatedNames,
    annotateConfig,
  );

  const { data: relationVersions, error: relationError } = useSWRImmutable(
    isOpen && getVersionEndpoint() ? "relationVersions" : null,
    fetchRelationVersions,
  );
  const { data: annotationVersions, error: annotationError } = useSWR(
    isOpen && versionedNames.length > 0
      ? ["annotationVersions", ...versionedNames]
      : null,
    () => fetchAnnotationVersions(versionedNames),
    { revalidateOnFocus: false },
  );

  const label = (name: string) => datasetConfig[name]?.label ?? name;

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
          {getVersionEndpoint() &&
            hops.map((hop, i) => (
              <li key={`hop-${i}`}>
                <strong>
                  {label(hop.src)} → {label(hop.dst)}
                </strong>
                :{" "}
                {relationError ? (
                  <span className="data_sources__none">Failed to load</span>
                ) : relationVersions ? (
                  <VersionText
                    markdown={
                      hop.key ? relationVersions.get(hop.key) : undefined
                    }
                  />
                ) : (
                  <span className="data_sources__none">Loading…</span>
                )}
              </li>
            ))}
          {annotatedNames.map((name) => (
            <li key={`annotation-${name}`}>
              <strong>{label(name)} annotation</strong>:{" "}
              {!versionedNames.includes(name) ? (
                <VersionText markdown={undefined} />
              ) : annotationError ? (
                <span className="data_sources__none">Failed to load</span>
              ) : annotationVersions ? (
                <VersionText markdown={annotationVersions.get(name)} />
              ) : (
                <span className="data_sources__none">Loading…</span>
              )}
            </li>
          ))}
          {!getVersionEndpoint() && annotatedNames.length === 0 && (
            <li className="data_sources__none">
              Show labels or annotations in the table to see their sources.
            </li>
          )}
        </ul>
      )}
    </div>
  );
};

export default ResultModalDataSources;
