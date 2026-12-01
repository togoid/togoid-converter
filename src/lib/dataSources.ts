import axios from "axios";

/**
 * Data sources（変換とアノテーションの元データのバージョン）の取得。
 * 2026-07-22 / 11-09 の打ち合わせの方針:
 * - ID ペアのバージョンは togoid-config の version/relation_version.tsv
 * - LABEL2ID のラベル辞書のバージョンは version/label2id_version.tsv
 * - アノテーションのバージョンは Grasp の `{dataset}_version { markdown }` をその都度取得する
 * どちらも表示用の Markdown 文字列を返す。
 */

/**
 * relation_version.tsv の置き場所（togoid-config の version/）。
 * NEXT_PUBLIC_VERSION_ENDPOINT があればそれを、無ければ NEXT_PUBLIC_DOCUMENT_ENDPOINT（togoid-config の docs/）の
 * 隣を使う。docs と同じブランチ（開発は develop、本番は production）のバージョン情報を読むことになる。
 * どちらも無ければ undefined を返し、ID ペアのバージョンは表示しない
 */
export const getVersionEndpoint = () => {
  if (process.env.NEXT_PUBLIC_VERSION_ENDPOINT) {
    return process.env.NEXT_PUBLIC_VERSION_ENDPOINT;
  }
  const docs = process.env.NEXT_PUBLIC_DOCUMENT_ENDPOINT;
  return docs?.endsWith("/docs")
    ? `${docs.slice(0, -"/docs".length)}/version`
    : undefined;
};

/**
 * 経路の 1 ホップ（src → dst）が使うリレーション名を返す。
 * togoid-config のリレーションは一方向にしか定義されないため、逆向きでも探す
 */
export const relationKeyOf = (
  src: string,
  dst: string,
  relationConfig: { [key: string]: unknown },
) => {
  if (`${src}-${dst}` in relationConfig) return `${src}-${dst}`;
  if (`${dst}-${src}` in relationConfig) return `${dst}-${src}`;
  return undefined;
};

/** relation_version.tsv（リレーション名<TAB>Markdown）を読み、空欄の行は除く */
export const parseVersionTsv = (text: string) => {
  const versions = new Map<string, string>();
  for (const line of text.split("\n")) {
    const tab = line.indexOf("\t");
    if (tab <= 0) continue;
    const markdown = line.slice(tab + 1).trim();
    if (markdown) versions.set(line.slice(0, tab).trim(), markdown);
  }
  return versions;
};

/**
 * togoid-config の version/ の表（名前<TAB>Markdown）を読む。
 * relation_version.tsv はリレーション名、label2id_version.tsv はデータセット名がキー
 */
const fetchVersionTable = async (file: string) => {
  const endpoint = getVersionEndpoint();
  if (!endpoint) return new Map<string, string>();
  const res = await axios.get<string>(`${endpoint}/${file}`, {
    responseType: "text",
    // 2026-12 時点で togoid-config の production には version/ がまだ無い。
    // 404 は「バージョン情報がまだ無い」として扱い、エラーにしない
    validateStatus: (status) => status === 200 || status === 404,
  });
  return res.status === 404
    ? new Map<string, string>()
    : parseVersionTsv(res.data);
};

/** ID ペアのバージョン（キーはリレーション名） */
export const fetchRelationVersions = () =>
  fetchVersionTable("relation_version.tsv");

/** LABEL2ID が使うラベル辞書のバージョン（キーはデータセット名） */
export const fetchLabel2idVersions = () =>
  fetchVersionTable("label2id_version.tsv");

/** Grasp に `{dataset}_version` があるデータセットだけを返す（Grasp のフィールド一覧で判定） */
export const datasetsWithAnnotationVersion = (
  names: string[],
  annotateConfig: string[],
) => names.filter((name) => annotateConfig.includes(`${name}_version`));

/** 複数データセットのアノテーションのバージョンを、1 回の GraphQL で取得する */
export const fetchAnnotationVersions = async (names: string[]) => {
  const versions = new Map<string, string>();
  if (names.length === 0) return versions;
  const fields = names.map((name) => `${name}_version { markdown }`).join(" ");
  const res = await axios.post<{
    data: { [key: string]: { markdown?: string } | null };
  }>(process.env.NEXT_PUBLIC_GRASP_ENDPOINT!, { query: `query { ${fields} }` });
  for (const name of names) {
    const markdown = res.data.data?.[`${name}_version`]?.markdown;
    if (markdown) versions.set(name, markdown);
  }
  return versions;
};
