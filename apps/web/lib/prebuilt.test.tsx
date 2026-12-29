import { QueryClient, QueryClientProvider, queryOptions, useQuery } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Prebuilt } from "./prebuilt";

const query = (queryFn: () => Promise<string>) => queryOptions({ queryKey: ["words"], queryFn });
const never = () => new Promise<string>(() => {});

function Words() {
  return <p>{useQuery({ ...query(never), enabled: false }).data ?? "nothing"}</p>;
}

describe("Prebuilt", () => {
  it("hands what it loaded to the queries inside it", async () => {
    const page = await Prebuilt({
      load: (client) => client.fetchQuery(query(async () => "from the build")),
      children: <Words />,
    });
    render(<QueryClientProvider client={new QueryClient()}>{page}</QueryClientProvider>);
    expect(screen.getByText("from the build")).toBeInTheDocument();
  });

  // Catches: a site published with empty pages because the API was down while it was built.
  it("fails when the data does", async () => {
    const load = (client: QueryClient) =>
      client.fetchQuery(query(() => Promise.reject(new Error("the API is down"))));
    await expect(Prebuilt({ load, children: null })).rejects.toThrow("the API is down");
  });
});
