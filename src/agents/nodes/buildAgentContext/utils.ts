import Parser, { type SyntaxNode, type Language } from "tree-sitter";
import getOctokit from "../../../config/octokit";
import JavaScript from "tree-sitter-javascript";
import Python from "tree-sitter-python";
import Java from "tree-sitter-java";

// for js python java languages
const SCOPE_NODE_TYPES = [
    'function_declaration', 'function_definition',
    'method_definition', 'method_declaration',
    'arrow_function',
    'class_declaration', 'class_definition',
    'constructor_declaration'
];

function getParserForFile(filePath: string): Parser {
    const parser = new Parser();

    if (filePath.endsWith('.py')) {
        parser.setLanguage(Python as Language);
    } else if (filePath.endsWith('.java')) {
        parser.setLanguage(Java as Language);
    } else {
        parser.setLanguage(JavaScript as Language);
    }

    return parser;
}

async function fetchFileContent(owner: string, repo: string, filePath: string, ref: string): Promise<string | null> {
    try {
        const octokit = await getOctokit();
        const response = await octokit.request("GET /repos/{owner}/{repo}/contents/{path}", {
            owner,
            repo,
            path: filePath,
            ref,
        });

        if ('content' in response.data && typeof response.data.content === 'string') {
            return Buffer.from(response.data.content, 'base64').toString('utf-8');
        }
        return null;
    } catch (error) {
        console.error(`Dosya çekilemedi (${filePath}):`, error);
        return null;
    }
}

function getEnclosingScope(fileContent: string, targetLine: number, filePath: string) {
    const parser = getParserForFile(filePath);
    const tree = parser.parse(fileContent);
    const lineIndex = Math.max(0, targetLine - 1);
    let currentNode: SyntaxNode | null = tree.rootNode.descendantForPosition({ row: lineIndex, column: 0 });

    while (currentNode) {
        if (SCOPE_NODE_TYPES.includes(currentNode.type)) {
            const nameNode = currentNode.childForFieldName('name');
            const scopeType = currentNode.type.includes('class') ? 'class' : 'function';

            return {
                functionName: nameNode ? nameNode.text : `anonymous_${scopeType}`,
                startLine: currentNode.startPosition.row + 1,
                endLine: currentNode.endPosition.row + 1,
                codeSnippet: currentNode.text,
            };
        }
        currentNode = currentNode.parent;
    }

    return {
        functionName: 'global_file_scope',
        startLine: 1,
        endLine: fileContent.split('\n').length,
        codeSnippet: fileContent,
    };
}

export { getEnclosingScope, fetchFileContent }