import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ResumeMdx } from "@/app/resume/components/resume-mdx";

describe("ResumeMdx", () => {
  it("strips headings, comments, and custom MDX tags while keeping bullets and links", async () => {
    const input = `
{/* secret comment */}
## Highlights
<Card title="Demo">
- Built **Teppantora** (<Link href="https://teppantorabd.com">Live Link</Link>)
- Used <Stack name="Next.js" /> and Prisma
</Card>
`;
    const element = await ResumeMdx({ source: input });
    const html = renderToStaticMarkup(element);

    expect(html).not.toContain("<h2");
    expect(html).not.toContain("Highlights");
    expect(html).not.toContain("secret comment");
    expect(html).not.toContain("<Card");
    expect(html).not.toContain("<Stack");
    expect(html).toContain("<ul");
    expect(html).toContain("Teppantora");
    expect(html).toContain('href="https://teppantorabd.com"');
  });
});
