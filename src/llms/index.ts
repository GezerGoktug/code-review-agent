import { ChatOpenAI } from "@langchain/openai";
import { Agent, fetch as undiciFetch } from "undici";

const dispatcher = new Agent({
    headersTimeout: 60 * 60 * 1000,
    bodyTimeout: 60 * 60 * 1000,
});

const callQwenModel = new ChatOpenAI({
    model: "qwen3-coder-30b-a3b-instruct-mlx",
    apiKey: "lm-studio",
    configuration: {
        baseURL: "http://host.docker.internal:1235/v1",
        fetch: ((url: any, init: any) =>
            undiciFetch(url, { ...init, dispatcher })) as unknown as typeof fetch,
    },
    maxTokens: 24576,
    temperature: 0.2,
    timeout: 60 * 60 * 1000,
    maxRetries: 0,
})

export default callQwenModel;