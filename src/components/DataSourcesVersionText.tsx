import ReactMarkdown from "react-markdown";

const markdownComponents = {
  a: ({ node, ...props }: any) => (
    <a {...props} target="_blank" rel="noopener noreferrer" />
  ),
  // 1 行の文字列なので、段落の余白を付けない
  p: ({ node, ...props }: any) => <span {...props} />,
};

/** Data sources の 1 項目のバージョン。togoid-config / Grasp が返す Markdown をそのまま描画する */
const DataSourcesVersionText = ({
  markdown,
}: {
  markdown: string | undefined;
}) =>
  markdown ? (
    <ReactMarkdown components={markdownComponents}>{markdown}</ReactMarkdown>
  ) : (
    <span className="data_sources__none">No version information</span>
  );

export default DataSourcesVersionText;
