import { condominioHref, escapeHtml } from "@/lib/encoding";

describe("encoding de saídas dinâmicas", () => {
  it("mantém caracteres do usuário dentro de um único segmento e de parâmetros", () => {
    const href = condominioHref("condo/um?x=1", "user&perfil=ADMINISTRADOR", "MORADOR", "/historico");
    expect(href).toBe("/condo%2Fum%3Fx%3D1/historico?user=user%26perfil%3DADMINISTRADOR&perfil=MORADOR");
  });

  it("escapa caracteres com significado em HTML sem alterar texto comum", () => {
    expect(escapeHtml(`<img src="x" onerror='x'>&`)).toBe(
      "&lt;img src=&quot;x&quot; onerror=&#39;x&#39;&gt;&amp;",
    );
    expect(escapeHtml("Maria Silva")).toBe("Maria Silva");
  });
});
