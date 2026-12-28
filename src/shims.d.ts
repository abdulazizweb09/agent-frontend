declare module 'react-syntax-highlighter' {
  import type { ComponentType } from 'react';
  export const Prism: ComponentType<Record<string, unknown>>;
  export const PrismLight: ComponentType<Record<string, unknown>>;
  export default Prism;
}

declare module 'react-syntax-highlighter/dist/esm/styles/prism' {
  export const oneDark: Record<string, unknown>;
  export const oneLight: Record<string, unknown>;
  const styles: Record<string, Record<string, unknown>>;
  export default styles;
}
