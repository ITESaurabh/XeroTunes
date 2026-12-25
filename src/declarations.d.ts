/// <reference types="react" />

/** Wildcard declaration for svg-react-loader webpack imports */
declare module 'svg-react-loader*' {
  const ReactComponent: React.FC<React.SVGProps<SVGSVGElement>>;
  export default ReactComponent;
}

declare module '*.png' {
  const src: string;
  export default src;
}

/** The file's text, via the asset/source rule in webpack.renderer.config.ts. */
declare module '*.md' {
  const text: string;
  export default text;
}

/** Written by scripts/thirdPartyLicenses.ts, so it's missing until Forge first runs. */
declare module '*/third-party-licenses.json' {
  const groups: {
    license: string;
    text: string;
    packages: { name: string; version: string; license: string; notices: string[] }[];
  }[];
  export default groups;
}
