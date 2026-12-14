import Bounty

open Bounty

theorem Solution.target : Bounty.Target := by
  intro lp held supply nav total minimum wallet pool capital market h w d c ok
  simp only [redeem] at ok
  split at ok
  · next valid =>
      cases ok
      dsimp only
      rcases valid with ⟨_,_,_,_,_,_,_,_,_,_,positive | ⟨zero,absent⟩⟩
      · exact ⟨by omega,by omega,rfl,by omega,by omega,by omega,by omega,
          fun eq => by omega,by omega⟩
      · exact ⟨by omega,by omega,rfl,by omega,by omega,by omega,by omega,
          fun eq => ⟨by omega,zero,absent⟩,by omega⟩
  · contradiction
