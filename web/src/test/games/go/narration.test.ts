import { describe } from "vitest";
import type { VoiceManifest } from "../../../core/narration";
import manifest from "../../../go/voiceManifest.json";
import { checkVoices } from "../shared/voiceChecks";

describe("the teacher's voice", () => checkVoices("go", manifest as VoiceManifest));
