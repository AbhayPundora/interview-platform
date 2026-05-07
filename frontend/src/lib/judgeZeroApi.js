const JUDGE0_API = "https://ce.judge0.com";

const LANGUAGE_IDS = {
  javascript: 63,
  python: 71,
  java: 62,
  cpp: 54,
};

function getFileExtension(language) {
  const extensions = {
    javascript: "js",
    python: "py",
    java: "java",
    cpp: "cpp",
  };
  return extensions[language] || "txt";
}

function prepareCode(language, code) {
  if (language === "java") {
    const publicClassMatch = code.match(/public\s+class\s+(\w+)/);
    const anyClassMatch = code.match(/(?:^|\n)\s*class\s+(\w+)/);

    if (publicClassMatch) {
      // Has public class — just rename to Main if needed
      if (publicClassMatch[1] !== "Main") {
        return code.replace(/public\s+class\s+\w+/, "public class Main");
      }
      return code;
    } else if (anyClassMatch) {
      // Has a non-public class (e.g. class Solution) — add Main class wrapper with a call, don't nest it
      const className = anyClassMatch[1];

      // Check if it has a main method inside
      const hasMain = code.includes("public static void main");

      if (hasMain) {
        // Just make that class public and rename to Main
        return code.replace(/class\s+\w+/, "public class Main");
      } else {
        // Add a separate Main class that calls into this class
        return `${code}\n\npublic class Main {\n    public static void main(String[] args) {\n        new ${className}().main(new String[]{});\n    }\n}`;
      }
    } else {
      // Bare code with no class — extract imports and wrap
      const importLines = [];
      const codeLines = [];

      code.split("\n").forEach((line) => {
        if (line.trim().startsWith("import ")) {
          importLines.push(line);
        } else {
          codeLines.push(line);
        }
      });

      const imports = importLines.join("\n");
      const body = codeLines.join("\n");

      return `${imports}${imports ? "\n" : ""}public class Main {\n    public static void main(String[] args) {\n${body}\n    }\n}`;
    }
  }

  if (language === "python") {
    if (code.includes("def main(")) {
      return code + '\n\nif __name__ == "__main__":\n    main()';
    }
    return code;
  }

  return code;
}

export async function executeCode(language, code) {
  try {
    const languageId = LANGUAGE_IDS[language];
    if (!languageId) {
      return { success: false, error: `Unsupported language: ${language}` };
    }

    const finalCode = prepareCode(language, code);

    const response = await fetch(
      `${JUDGE0_API}/submissions?base64_encoded=false&wait=true`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          language_id: languageId,
          source_code: finalCode,
        }),
      },
    );

    if (!response.ok) {
      return {
        success: false,
        error: `HTTP error! status: ${response.status}`,
      };
    }

    const data = await response.json();

    const output = data.stdout || "";
    const compile = data.compile_output || "";
    const error = data.stderr || "";

    if (compile) return { success: false, error: compile };
    if (error) return { success: false, error };

    return { success: true, output: output || "No output" };
  } catch (error) {
    return {
      success: false,
      error: `Failed to execute code: ${error.message}`,
    };
  }
}
