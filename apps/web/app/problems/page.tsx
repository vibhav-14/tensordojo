import type { Metadata } from "next";
import { topicTowersQuery } from "@/components/city/towers";
import { Catalogue } from "@/components/problems/catalogue";
import { CatalogueIntro } from "@/components/problems/catalogue-intro";
import { companiesQuery, problemListQuery, tagsQuery } from "@/components/problems/queries";
import { TopicTowers } from "@/components/problems/topic-towers";
import { Prebuilt } from "@/lib/prebuilt";

export const metadata: Metadata = {
  title: "Problems",
  description: "Browse machine-learning practice problems by difficulty, topic and company.",
};

/** Holds the first page of the whole list; the filters in the URL are applied in the browser. */
export default function ProblemsPage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6">
      <CatalogueIntro />
      <Prebuilt
        load={(client) =>
          Promise.all([
            client.fetchQuery(tagsQuery()),
            client.fetchQuery(companiesQuery()),
            client.fetchQuery(topicTowersQuery(null)),
            client.fetchQuery(problemListQuery({ page: 1 }, null)),
          ])
        }
      >
        <TopicTowers />
        <Catalogue />
      </Prebuilt>
    </div>
  );
}
