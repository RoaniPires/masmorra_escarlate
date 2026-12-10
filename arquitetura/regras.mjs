// Regras de ESLint que travam o ECS. A explicação de cada uma está em docs/arquitetura.md.
import path from "node:path";
import { CAMADAS, PURAS, SO_LEITURA } from "./camadas.mjs";

const SRC = path.resolve(import.meta.dirname, "..", "src");

/** Camada de um caminho absoluto: nome da pasta, "raiz" para src/*.ts, null fora de src. */
function camadaDe(arquivo) {
  const partes = path.relative(SRC, arquivo).split(path.sep);
  if (partes[0] === ".." || path.isAbsolute(partes[0])) return null;
  return partes.length === 1 ? "raiz" : partes[0];
}

const pacoteDe = (origem) =>
  origem.split("/").slice(0, origem.startsWith("@") ? 2 : 1).join("/");

const importacoes = {
  create(context) {
    const camada = camadaDe(context.filename);
    const regra = CAMADAS[camada];

    function conferir(no, origem) {
      if (!origem) return;
      const relativa = origem.startsWith(".");
      const alvo = relativa ? path.resolve(path.dirname(context.filename), origem) : null;
      const destino = relativa ? camadaDe(alvo) : null;

      if (relativa && destino === null) {
        context.report({ node: no, message: `ECS: "${origem}" aponta para fora de src.` });
        return;
      }
      if (!regra) return; // src/*.ts monta o jogo e pode importar tudo
      if (!relativa) {
        if (!regra.pacotes.includes(pacoteDe(origem))) {
          context.report({ node: no, message: `ECS: ${camada}/ não pode importar o pacote "${origem}".` });
        }
        return;
      }
      if (destino === camada) {
        if (camada === "sistemas") {
          context.report({ node: no, message: "ECS: um sistema não importa outro. Eles conversam pelos componentes." });
        }
        return;
      }
      if (!regra.pastas.includes(destino)) {
        context.report({ node: no, message: `ECS: ${camada}/ não pode importar de ${destino}/.` });
        return;
      }
      if (SO_LEITURA.includes(camada) && destino === "mundo") {
        const nomes = no.specifiers?.map((s) => s.imported?.name) ?? [];
        if (nomes.length === 0 || nomes.some((nome) => nome !== "MundoLeitura")) {
          context.report({ node: no, message: `ECS: ${camada}/ só lê o mundo; de mundo/, importe apenas MundoLeitura.` });
        }
      }
    }

    return {
      ImportDeclaration: (no) => conferir(no, no.source.value),
      ExportNamedDeclaration: (no) => conferir(no, no.source?.value),
      ExportAllDeclaration: (no) => conferir(no, no.source.value),
      TSImportType: (no) => conferir(no, no.source?.value ?? no.argument?.literal?.value),
      ImportExpression(no) {
        if (no.source.type === "Literal") conferir(no, no.source.value);
        else context.report({ node: no, message: "ECS: import() só com caminho fixo." });
      },
    };
  },
};

const componenteSoDados = {
  create(context) {
    const recusa = (no) =>
      context.report({ node: no, message: "ECS: componente é só dado. Comportamento vai em sistemas/." });
    return {
      Program(programa) {
        for (const no of programa.body) {
          const alvo = no.type === "ExportNamedDeclaration" && no.declaration ? no.declaration : no;
          const tipo =
            alvo.type === "TSInterfaceDeclaration" ||
            alvo.type === "TSTypeAliasDeclaration" ||
            (alvo.type === "ImportDeclaration" && alvo.importKind === "type") ||
            (alvo.type === "ExportNamedDeclaration" && alvo.exportKind === "type");
          if (!tipo) recusa(no);
        }
      },
      TSFunctionType: recusa,
      TSMethodSignature: recusa,
      TSConstructorType: recusa,
    };
  },
};

const literal = (no) =>
  no?.type === "Literal" ||
  (no?.type === "UnaryExpression" && literal(no.argument)) ||
  (no?.type === "BinaryExpression" && literal(no.left) && literal(no.right));

const formatoDoSistema = {
  create(context) {
    const base = path.basename(context.filename, ".ts");
    const esperado =
      "sistema" + base.split("-").map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join("");
    return {
      Program(programa) {
        const exportados = [];
        for (const no of programa.body) {
          if (/^(ImportDeclaration|FunctionDeclaration|TSInterfaceDeclaration|TSTypeAliasDeclaration)$/.test(no.type)) continue;
          if (no.type === "VariableDeclaration" && no.kind === "const" && no.declarations.every((d) => literal(d.init))) continue;
          if (no.type === "ExportNamedDeclaration" && no.declaration?.type === "FunctionDeclaration") {
            exportados.push(no.declaration);
            continue;
          }
          context.report({
            node: no,
            message: "ECS: sistema não guarda estado nem exporta outra coisa. No topo, só imports, tipos, funções e constantes numéricas ou de texto.",
          });
        }
        const [unico] = exportados;
        if (exportados.length !== 1 || unico.id.name !== esperado) {
          context.report({ node: programa, message: `ECS: este arquivo deve exportar só a função ${esperado}.` });
        } else if (unico.params.length > 2 || unico.async || unico.generator) {
          context.report({ node: unico, message: `ECS: a forma de um sistema é ${esperado}(mundo, quadro), síncrona.` });
        }
      },
    };
  },
};

const semEstadoGlobal = {
  create(context) {
    return {
      "Program > VariableDeclaration[kind!='const'], Program > ExportNamedDeclaration > VariableDeclaration[kind!='const']"(no) {
        context.report({ node: no, message: "ECS: estado do jogo mora no mundo, não em variável de módulo." });
      },
    };
  },
};

const plugin = {
  rules: {
    importacoes,
    "componente-so-dados": componenteSoDados,
    "formato-do-sistema": formatoDoSistema,
    "sem-estado-global": semEstadoGlobal,
  },
};

const pastas = (nomes) => nomes.map((nome) => `src/${nome}/**/*.ts`);
const testes = ["src/**/*.test.ts"];
const doNavegador = [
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
        { selector: "UnaryExpression[operator='delete']", message: "ECS: tire componente com mundo.removeComponent." },
        { selector: "CallExpression[callee.object.name='Object'][callee.property.name=/^(assign|defineProperty)$/]", message: "ECS: ponha componente com mundo.addComponent." },
      ],
    },
  },
  { files: ["src/**/*.ts"], ignores: testes, rules: { "ecs/importacoes": "error" } },
  {
    files: pastas(PURAS),
    ignores: testes,
    rules: {
      "ecs/sem-estado-global": "error",
      "no-restricted-globals": [
        "error",
        ...doNavegador.map((name) => ({ name, message: "ECS: esta camada roda sem navegador. Tempo e entrada chegam pelo quadro." })),
      ],
      "no-restricted-properties": [
        "error",
        { object: "Math", property: "random", message: "ECS: use quadro.sortear(), para o teste poder fixar o valor." },
      ],
    },
  },
  { files: pastas(["componentes"]), rules: { "ecs/componente-so-dados": "error" } },
  { files: pastas(["sistemas"]), ignores: testes, rules: { "ecs/formato-do-sistema": "error" } },
  { files: ["src/main.ts"], rules: { "max-lines": ["error", { max: 80, skipBlankLines: true, skipComments: true }] } },
];
