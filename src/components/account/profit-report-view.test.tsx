import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { ProfitReportView } from "./profit-report-view";

it("A203-F01 shows each saved party ID on compact profitability cards", () => {
  const html = renderToStaticMarkup(<ProfitReportView billWise={false} data={{
    title: "Party profitability",
    columns: ["Party", "Quantity", "Revenue", "COGS", "Profit", "Margin %", "Party ID"],
    rows: [
      ["Same party name", "1", "100", "0", "100", "100.00", "party-first"],
      ["Same party name", "1", "100", "0", "100", "100.00", "party-second"],
    ],
  }} />);
  const cards = [...html.matchAll(/<article>([\s\S]*?)<\/article>/g)].map(match => match[1]);
  expect(cards).toHaveLength(2);
  expect(cards[0]).toContain("Party ID: party-first");
  expect(cards[1]).toContain("Party ID: party-second");
});
