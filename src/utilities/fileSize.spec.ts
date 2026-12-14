import { describe, expect, it } from "vitest";
import { formatApproximateFileSize, formatFileSize } from "./fileSize";

describe("formatFileSize", () => {
  it("formats byte values", () => {
    expect(formatFileSize(0)).toBe("0 bytes");
    expect(formatFileSize(1)).toBe("1 byte");
    expect(formatFileSize(1023)).toBe("1023 bytes");
  });

  it("formats kilobyte values", () => {
    expect(formatFileSize(1024)).toBe("1.0 KB");
    expect(formatFileSize(1024 * 1024 - 1)).toBe("1024.0 KB");
  });

  it("formats megabyte values", () => {
    expect(formatFileSize(1024 * 1024)).toBe("1.0 MB");
    expect(formatFileSize(1024 * 1024 * 1024 - 1)).toBe("1024.0 MB");
  });

  it("formats gigabyte values", () => {
    expect(formatFileSize(1024 * 1024 * 1024)).toBe("1.0 GB");
  });
});

describe("formatApproximateFileSize", () => {
  it("doesn't go below a megabyte", () => {
    expect(formatApproximateFileSize(0)).toBe("less than 1 MB");
    expect(formatApproximateFileSize(1024 * 1024 - 1)).toBe("less than 1 MB");
  });

  it("rounds to whole megabytes", () => {
    expect(formatApproximateFileSize(1024 * 1024)).toBe("about 1 MB");
    expect(formatApproximateFileSize(31.8 * 1024 * 1024)).toBe("about 32 MB");
  });

  it("switches to gigabytes instead of showing 1024 MB", () => {
    expect(formatApproximateFileSize(1024 * 1024 * 1024 - 1)).toBe("about 1.0 GB");
    expect(formatApproximateFileSize(1.5 * 1024 * 1024 * 1024)).toBe("about 1.5 GB");
  });
});
