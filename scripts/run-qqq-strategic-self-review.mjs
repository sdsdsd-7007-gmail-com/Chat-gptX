import {readFile,writeFile} from "node:fs/promises";
import {reviewStrategicArchitecture} from "../src/qqq-strategic-self-review.mjs";
function arg(name){const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]:null;}
const inputPath=arg("--input"),outputPath=arg("--output");
if(!inputPath||!outputPath){console.error("Usage: node scripts/run-qqq-strategic-self-review.mjs --input <review.json> --output <report.json>");process.exit(64);}
try{const input=JSON.parse(await readFile(inputPath,"utf8"));const report=reviewStrategicArchitecture(input);await writeFile(outputPath,JSON.stringify(report,null,2)+"\n","utf8");console.log(JSON.stringify({reviewId:report.reviewId,status:report.status,actionCount:report.prioritizedActions.length,output:outputPath}));process.exitCode=report.status==="HOLD"?2:report.status==="DEGRADED"?1:0;}catch(error){console.error(JSON.stringify({error:error.code||"REVIEW_FAILED",message:error.message}));process.exitCode=1;}
