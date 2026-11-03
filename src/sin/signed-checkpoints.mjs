import { createHash, verify as verifySignature, createPublicKey } from 'node:crypto';
import { canonicalize } from './evidence-integrity.mjs';
const hash=value=>createHash('sha256').update(canonicalize(value)).digest('hex');
const isHash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
export async function publishSignedCheckpoint({events,sequence,previousCheckpointHash=null,signer,externalStore,createdAt}={}) {
  if(!Array.isArray(events)||!Number.isSafeInteger(sequence)||sequence<1||!signer||typeof signer.sign!=='function'||typeof signer.keyId!=='string'||!externalStore||typeof externalStore.appendCheckpoint!=='function'||typeof createdAt!=='string'||!Number.isFinite(Date.parse(createdAt)))return{valid:false,reason:'INVALID_CHECKPOINT_INPUT'};
  const body={format:'SIN-CHECKPOINT-v1',sequence,eventCount:events.length,ledgerHeadHash:events.length?events[events.length-1].eventHash:'0'.repeat(64),previousCheckpointHash,createdAt,signerKeyId:signer.keyId};
  if(!isHash(body.ledgerHeadHash)||(previousCheckpointHash!==null&&!isHash(previousCheckpointHash)))return{valid:false,reason:'INVALID_CHECKPOINT_HASH'};
  try {
    const signature=await signer.sign(Buffer.from(canonicalize(body),'utf8'));
    const checkpoint={...body,signature:Buffer.from(signature).toString('base64'),checkpointHash:hash(body)};
    const receipt=await externalStore.appendCheckpoint(checkpoint,{mode:'APPEND_ONLY'});
    if(!receipt||receipt.accepted!==true||receipt.recordId==null)return{valid:false,reason:'EXTERNAL_STORE_DID_NOT_CONFIRM_APPEND'};
    return{valid:true,checkpoint,externalReceipt:receipt};
  } catch { return {valid:false,reason:'CHECKPOINT_SIGN_OR_EXTERNAL_APPEND_FAILED'}; }
}
export function verifySignedCheckpoint({checkpoint,publicKeyPem,expectedPreviousHash=null}={}) {
  if(!checkpoint||checkpoint.format!=='SIN-CHECKPOINT-v1'||!isHash(checkpoint.ledgerHeadHash)||!isHash(checkpoint.checkpointHash)||typeof checkpoint.signature!=='string'||!Number.isSafeInteger(checkpoint.sequence)||checkpoint.sequence<1)return{valid:false,reason:'INVALID_CHECKPOINT_FORMAT'};
  const {signature,checkpointHash,...body}=checkpoint;
  if(hash(body)!==checkpointHash)return{valid:false,reason:'CHECKPOINT_HASH_MISMATCH'};
  if(body.previousCheckpointHash!==expectedPreviousHash)return{valid:false,reason:'CHECKPOINT_LINK_MISMATCH'};
  try {
    const key=createPublicKey(publicKeyPem);
    if(key.asymmetricKeyType!=='ed25519')return{valid:false,reason:'CHECKPOINT_KEY_NOT_ED25519'};
    const bytes=Buffer.from(signature,'base64');
    if(bytes.length!==64||!verifySignature(null,Buffer.from(canonicalize(body),'utf8'),key,bytes))return{valid:false,reason:'CHECKPOINT_SIGNATURE_INVALID'};
    return{valid:true,checkpointHash,ledgerHeadHash:body.ledgerHeadHash,sequence:body.sequence};
  } catch { return {valid:false,reason:'CHECKPOINT_VERIFICATION_ERROR'}; }
}
