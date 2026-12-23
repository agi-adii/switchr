import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PairTool } from "@/components/tool/pair-tool";
import { ToolPage } from "@/components/tool-page";
import { getAllPseoSlugs, getPseoPairBySlug } from "@/lib/pseo-registry";
import { pageFromPair, toolMetadata, toolsForSlugs } from "@/lib/tool-pages";

interface Props {
  params: Promise<{ pair: string }>;
}

export function generateStaticParams() {
  return getAllPseoSlugs().map((pair) => ({ pair }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const pair = getPseoPairBySlug((await params).pair);
  return pair ? toolMetadata(pageFromPair(pair)) : { title: "Page not found" };
}

export default async function ConvertPairPage({ params }: Props) {
  const pair = getPseoPairBySlug((await params).pair);
  if (!pair) notFound();
  return (
    <ToolPage page={pageFromPair(pair)} related={toolsForSlugs(pair.relatedSlugs)}>
      <PairTool
        slug={pair.slug}
        fromFormat={pair.fromFormat}
        accept={pair.accept}
        defaultTarget={pair.defaultTarget}
        targets={[...new Set([...pair.recommendedFormats, ...(pair.moreFormats ?? [])])]}
      />
    </ToolPage>
  );
}
