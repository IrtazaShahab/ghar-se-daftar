import assert from "node:assert/strict";
import { test } from "node:test";
import { POST } from "../src/app/api/chat/route";
import { generateAssistantReply } from "../src/lib/ai/gemini";
import { formatMenuForPrompt } from "../src/lib/ai/prompts";
import { DEFAULT_SERVICE_WINDOWS } from "../src/lib/orders/service-windows";

test("chat API validates requests before checking Gemini configuration", async () => {
  const key = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  const request = (body: unknown) => new Request("http://localhost/api/chat", { method: "POST", body: JSON.stringify(body) });
  try {
    assert.equal((await POST(request({ messages: [{ role: "system", content: "invalid" }] }))).status, 400);
    assert.equal((await POST(request("é".repeat(34_000)))).status, 413);
    const response = await POST(request({ messages: [{ role: "user", content: "Aaj kya mil sakta hai?" }] }));
    assert.equal(response.status, 503);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal((await response.json()).code, "not_configured");
  } finally {
    if (key !== undefined) process.env.GEMINI_API_KEY = key;
  }
});

test("SDK sends conversation history and handles provider replies, tool calls and quota errors", async (t) => {
  const key = process.env.GEMINI_API_KEY;
  const baseUrl = process.env.GEMINI_API_BASE_URL;
  process.env.GEMINI_API_KEY = "test-key";
  delete process.env.GEMINI_API_BASE_URL;
  const args = {
    systemInstruction: "Use the current menu.",
    turns: [
      { role: "user" as const, content: "What is on the menu?" },
      { role: "assistant" as const, content: "The menu changes each week." },
      { role: "user" as const, content: "Aur bhai, 500 mein kya milega?" }
    ]
  };
  let status = 200;
  let part: object = { text: "Rs. 500 mein daal mil sakti hai." };
  const fetchMock = t.mock.method(globalThis, "fetch", async (_url: unknown, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    assert.deepEqual(body.contents.map(({ role }: { role: string }) => role), ["user", "model", "user"]);
    assert.equal(body.tools[0].functionDeclarations[0].name, "track_customer_order");
    return Response.json(status === 200
      ? { candidates: [{ content: { role: "model", parts: [part] }, finishReason: "STOP" }] }
      : { error: { code: status, message: "Quota exhausted", status: "RESOURCE_EXHAUSTED" } }, { status });
  });
  try {
    assert.deepEqual(await generateAssistantReply(args), { reply: "Rs. 500 mein daal mil sakti hai." });
    part = { functionCall: { name: "track_customer_order", args: { language: "roman-urdu" } } };
    assert.deepEqual(await generateAssistantReply(args), { orderLookup: { language: "roman-urdu" } });
    status = 429;
    await assert.rejects(generateAssistantReply(args), { code: "rate_limited" });
  } finally {
    fetchMock.mock.restore();
    if (key === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = key;
    if (baseUrl !== undefined) process.env.GEMINI_API_BASE_URL = baseUrl;
  }
});

test("menu grounding follows cutoffs, includes delivery in budget totals and reflects dish edits", () => {
  const option = { id: "dish", name: "Test daal", price: 375, description: "Lentils", items: "Roti", isAvailable: true };
  const knowledge = {
    now: new Date("2026-12-01T04:00:00Z"),
    windows: [...DEFAULT_SERVICE_WINDOWS],
    menu: {
      status: "ok" as const,
      menu: { weekId: "week", title: "Test week", days: [{ id: "day", dayName: "Tuesday", isAddon: false, options: [option] }] }
    }
  };
  const before = formatMenuForPrompt(knowledge);
  assert.match(before, /\(TODAY\)/);
  assert.match(before, /"pricePkr":375,"available":true,"singleItemTotalWithDeliveryPkr":475/);
  option.price = 480;
  option.isAvailable = false;
  const after = formatMenuForPrompt({ ...knowledge, now: new Date("2026-12-01T18:00:00Z") });
  assert.doesNotMatch(after, /\(TODAY\)/);
  assert.match(after, /"pricePkr":480,"available":false,"singleItemTotalWithDeliveryPkr":null/);
});
