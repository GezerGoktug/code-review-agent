import { ChatOllama } from "@langchain/ollama";

const callOllamaGptModel = new ChatOllama({
    model: "gpt-oss:20b:cloud",
    baseUrl: "http://host.docker.internal:11434",
})

export default callOllamaGptModel;