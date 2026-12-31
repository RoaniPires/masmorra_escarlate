// ESLint rules that enforce the ECS. docs/arquitetura.md explains each one.
import path from "node:path";
import { LAYERS, PURE, READ_ONLY, systemName } from "./layers.mjs";

const SRC = path.resolve(import.meta.dirname, "..", "src");

/** Layer of an absolute path: the folder name, "src" for src/*.ts, null outside src. */
function layerOf(file) {
  const parts = path.relative(SRC, file).split(path.sep);
  if (parts[0] === ".." || path.isAbsolute(parts[0])) return null;
  return parts.length === 1 ? "src" : parts[0];
}

const packageOf = (source) =>
  source.split("/").slice(0, source.startsWith("@") ? 2 : 1).join("/");

const imports = {
  create(context) {
    const layer = layerOf(context.filename);
    const rule = LAYERS[layer];

    function check(node, source) {
      if (!source) return;
      const isRelative = source.startsWith(".");
      const target = isRelative ? path.resolve(path.dirname(context.filename), source) : null;
      const targetLayer = isRelative ? layerOf(target) : null;

      if (isRelative && targetLayer === null) {
        context.report({ node, message: `ECS: "${source}" aponta para fora de src.` });
        return;
      }
      if (!rule) return; // src/*.ts assembles the game and may import anything
      if (!isRelative) {
        if (!rule.packages.includes(packageOf(source))) {
          context.report({ node, message: `ECS: ${layer}/ não pode importar o pacote "${source}".` });
        }
        return;
      }
      if (targetLayer === layer) {
        if (layer === "systems") {
          context.report({ node, message: "ECS: um sistema não importa outro. Eles conversam pelos componentes." });
        }
        return;
      }
      if (!rule.folders.includes(targetLayer)) {
        context.report({ node, message: `ECS: ${layer}/ não pode importar de ${targetLayer}/.` });
        return;
      }
      if (READ_ONLY.includes(layer) && targetLayer === "world") {
        const names = node.specifiers?.map((s) => s.imported?.name) ?? [];
        if (names.length === 0 || names.some((name) => name !== "ReadonlyWorld")) {
          context.report({ node, message: `ECS: ${layer}/ só lê o mundo; de world/, importe apenas ReadonlyWorld.` });
        }
      }
    }

    return {
      ImportDeclaration: (node) => check(node, node.source.value),
      ExportNamedDeclaration: (node) => check(node, node.source?.value),
      ExportAllDeclaration: (node) => check(node, node.source.value),
      TSImportType: (node) => check(node, node.source?.value ?? node.argument?.literal?.value),
      ImportExpression(node) {
        if (node.source.type === "Literal") check(node, node.source.value);
        else context.report({ node, message: "ECS: import() só com caminho fixo." });
      },
    };
  },
};

const dataOnlyComponent = {
  create(context) {
    const reject = (node) =>
      context.report({ node, message: "ECS: componente é só dado. Comportamento vai em systems/." });
    return {
      Program(program) {
        for (const node of program.body) {
          const target = node.type === "ExportNamedDeclaration" && node.declaration ? node.declaration : node;
          const isType =
            target.type === "TSInterfaceDeclaration" ||
            target.type === "TSTypeAliasDeclaration" ||
            (target.type === "ImportDeclaration" && target.importKind === "type") ||
            (target.type === "ExportNamedDeclaration" && target.exportKind === "type");
          if (!isType) reject(node);
        }
      },
      TSFunctionType: reject,
      TSMethodSignature: reject,
      TSConstructorType: reject,
    };
  },
};

const literal = (node) =>
  node?.type === "Literal" ||
  (node?.type === "UnaryExpression" && literal(node.argument)) ||
  (node?.type === "BinaryExpression" && literal(node.left) && literal(node.right));

const systemShape = {
  create(context) {
    const expected = systemName(path.basename(context.filename, ".ts"));
    return {
      Program(program) {
        const exported = [];
        for (const node of program.body) {
          if (/^(ImportDeclaration|FunctionDeclaration|TSInterfaceDeclaration|TSTypeAliasDeclaration)$/.test(node.type)) continue;
          if (node.type === "VariableDeclaration" && node.kind === "const" && node.declarations.every((d) => literal(d.init))) continue;
          if (node.type === "ExportNamedDeclaration" && node.declaration?.type === "FunctionDeclaration") {
            exported.push(node.declaration);
            continue;
          }
          context.report({
            node,
            message: "ECS: sistema não guarda estado nem exporta outra coisa. No topo, só imports, tipos, funções e constantes numéricas ou de texto.",
          });
        }
        const [only] = exported;
        if (exported.length !== 1 || only.id.name !== expected) {
          context.report({ node: program, message: `ECS: este arquivo deve exportar só a função ${expected}.` });
        } else if (only.params.length > 2 || only.async || only.generator) {
          context.report({ node: only, message: `ECS: a forma de um sistema é ${expected}(world, frame), síncrona.` });
        }
      },
    };
  },
};

const noGlobalState = {
  create(context) {
    return {
      "Program > VariableDeclaration[kind!='const'], Program > ExportNamedDeclaration > VariableDeclaration[kind!='const']"(node) {
        context.report({ node, message: "ECS: estado do jogo mora no mundo, não em variável de módulo." });
      },
    };
  },
};

const plugin = {
  rules: {
    imports,
    "data-only-component": dataOnlyComponent,
    "system-shape": systemShape,
    "no-global-state": noGlobalState,
  },
};

const folders = (names) => names.map((name) => `src/${name}/**/*.ts`);
const tests = ["src/**/*.test.ts"];
const BROWSER_GLOBALS = [
  "window", "document", "globalThis", "self", "localStorage", "fetch", "performance", "Date",
  "requestAnimationFrame", "setTimeout", "setInterval",
];

export default [
  {
    files: ["src/**/*.ts"],
    plugins: { ecs: plugin },
    rules: {
      "no-restricted-syntax": [
        "error",
        { selector: "ClassDeclaration, ClassExpression", message: "ECS: sem classes. Dado vira componente, regra vira sistema." },
        { selector: "UnaryExpression[operator='delete']", message: "ECS: tire componente com world.removeComponent." },
        { selector: "CallExpression[callee.object.name='Object'][callee.property.name=/^(assign|defineProperty)$/]", message: "ECS: ponha componente com world.addComponent." },
      ],
    },
  },
  { files: ["src/**/*.ts"], ignores: tests, rules: { "ecs/imports": "error" } },
  {
    files: folders(PURE),
    ignores: tests,
    rules: {
      "ecs/no-global-state": "error",
      "no-restricted-globals": [
        "error",
        ...BROWSER_GLOBALS.map((name) => ({ name, message: "ECS: esta camada roda sem navegador. Tempo e entrada chegam pelo frame." })),
      ],
      "no-restricted-properties": [
        "error",
        { object: "Math", property: "random", message: "ECS: use frame.random(), para o teste poder fixar o valor." },
      ],
    },
  },
  { files: folders(["components"]), rules: { "ecs/data-only-component": "error" } },
  { files: folders(["systems"]), ignores: tests, rules: { "ecs/system-shape": "error" } },
  { files: ["src/main.ts"], rules: { "max-lines": ["error", { max: 80, skipBlankLines: true, skipComments: true }] } },
];
