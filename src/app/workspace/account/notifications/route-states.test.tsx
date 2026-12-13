import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import NotificationsError from "./error";
import Loading from "./loading";

it("announces loading independently of an empty notification list", () => {
  const markup = renderToStaticMarkup(<Loading />);
  expect(markup).toContain('role="status"');
  expect(markup).toContain("Loading notifications");
  expect(markup).not.toContain("No notifications");
});

it("offers a retry and Account return after a notification read failure", () => {
  const markup = renderToStaticMarkup(<NotificationsError reset={vi.fn()} />);
  expect(markup).toContain('role="alert"');
  expect(markup).toContain("Retry");
  expect(markup).toContain('href="/workspace/account"');
  expect(markup).not.toContain("No notifications");
});
