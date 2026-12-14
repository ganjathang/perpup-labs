import Init

namespace Bounty

structure Roles where
  vault : Nat
  receipt : Nat
  signer : Nat
  wallet : Nat
  dex : Nat
  portfolio : Nat
  authority : Nat
  mint : Nat
  pool : Nat
  token : Nat
  core : Nat

def wire (r : Roles) (market : Option Nat) :=
  [r.vault,r.receipt,r.signer,r.wallet,r.dex,r.portfolio,r.authority,
   r.mint,r.pool,r.token,r.core] ++ market.toList

def forward (keys : List Nat) : Option (Nat × List Nat) :=
  match keys with
  | [_,_,_,w,d,p,a,m,s,t,c] | [_,_,_,w,d,p,a,m,s,t,c,_] => some (c,[d,p,a,w,m,s,t])
  | _ => none

def Target : Prop := ∀ r market received,
  received = wire r market →
  forward received = some (r.core,[r.dex,r.portfolio,r.authority,r.wallet,r.mint,r.pool,r.token]) ∧
  (r.wallet ≠ r.pool →
    forward received ≠ some (r.core,[r.dex,r.portfolio,r.authority,r.pool,r.mint,r.wallet,r.token]))

end Bounty
