import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import BlogPage from "./blog/page";
import VideoPage from "./video-tutorials/page";

const mocks = vi.hoisted(() => ({ blog: vi.fn(), videos: vi.fn() }));
vi.mock("@/lib/db", () => ({
  db: {
    publicBlogPost: { findMany: mocks.blog },
    publicVideoTutorial: { findMany: mocks.videos },
  },
}));

const publishedRows = Array.from({ length: 1001 }, (_, index) => ({
  id: String(index),
  slug: `entry-${index}`,
  title: `Published entry ${index}`,
  publishedAt: new Date("2026-10-12T00:00:00Z"),
  videoUrl: "https://example.invalid/tutorial",
}));

beforeEach(() => {
  vi.resetAllMocks();
  const readPage = async ({ skip, take }: { skip: number; take: number }) =>
    publishedRows.slice(skip, skip + take);
  mocks.blog.mockImplementation(readPage);
  mocks.videos.mockImplementation(readPage);
});

it.each([
  { name: "blog", render: BlogPage, load: mocks.blog },
  { name: "tutorials", render: VideoPage, load: mocks.videos },
])("bounds a large $name listing to one ordered query per page", async ({ render, load }) => {
  const html = renderToStaticMarkup(await render({ searchParams: Promise.resolve({ page: "41" }) }));
  expect(load).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    where: expect.objectContaining({ isPublished: true }),
    orderBy: expect.arrayContaining([{ id: "desc" }]),
    skip: 960,
    take: 25,
  }));
  expect((html.match(/<article\b/g) ?? [])).toHaveLength(24);
  expect(html).toContain("Published entry 960");
  expect(html).not.toContain("Published entry 984");
  expect(html).toContain('href="?page=40"');
  expect(html).toContain('href="?page=42"');
});
