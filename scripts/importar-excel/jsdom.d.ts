// `jsdom` no trae tipos y no merece una dependencia: se declara solo lo que usa el lector (plan 005).
declare module "jsdom" {
  export class JSDOM {
    constructor(html?: string);
    readonly window: {
      readonly document: Document;
      readonly DOMParser: new () => { parseFromString(texto: string, tipo: "application/xml"): Document };
    };
  }
}
