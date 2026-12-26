import { IntegrityProvider } from "@/components/contests/integrity";

/**
 * One monitoring session per contest across its page and its problems, so moving between the
 * scoreboard and the problems neither restarts nor stops it (see IntegrityProvider).
 */
export default async function ContestLayout({ children, params }: LayoutProps<"/compete/[slug]">) {
  const { slug } = await params;
  return (
    <IntegrityProvider key={slug} slug={slug}>
      {children}
    </IntegrityProvider>
  );
}
