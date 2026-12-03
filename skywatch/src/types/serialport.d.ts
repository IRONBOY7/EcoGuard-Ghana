declare module "serialport" {
  export interface SerialPortOptions {
    path: string;
    baudRate: number;
  }
  export class SerialPort {
    constructor(options: SerialPortOptions, callback?: (error: Error | null) => void);
    on(event: "data", listener: (data: Buffer) => void): this;
    on(event: "error", listener: (error: Error) => void): this;
    on(event: "close", listener: () => void): this;
    close(): void;
  }
}
