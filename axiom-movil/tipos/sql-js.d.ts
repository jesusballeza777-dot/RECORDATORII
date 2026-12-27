// Tipos mínimos de sql.js (solo lo que usa la vista previa en navegador).
declare module "sql.js/dist/sql-asm.js" {
  type Valor = number | string | null | Uint8Array;
  interface Sentencia {
    bind(valores: Valor[]): boolean;
    step(): boolean;
    getAsObject(): Record<string, Valor>;
    free(): boolean;
  }
  interface BaseSql {
    exec(sql: string): unknown;
    run(sql: string, valores?: Valor[]): BaseSql;
    prepare(sql: string): Sentencia;
    getRowsModified(): number;
    export(): Uint8Array;
  }
  interface SqlJs {
    Database: new (datos?: Uint8Array) => BaseSql;
  }
  export default function initSqlJs(config?: object): Promise<SqlJs>;
}
