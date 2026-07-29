import { ChatOllama } from "@langchain/ollama";

const callOllamaGptModel = new ChatOllama({
    model: "gpt-oss:120b:cloud",
    baseUrl: "http://host.docker.internal:11434",
    numCtx: 131072,
    numPredict: 24576,
    temperature: 0.2,
})

export default callOllamaGptModel;