import Bounty
import WalletReservations
open Bounty
example : WalletReservations.transition ⟨1000000000000,0,0⟩ (.request 500000000000) = some ⟨500000000000,500000000000,0⟩ := by decide
example : WalletReservations.transition ⟨500000000000,500000000000,0⟩ .cancel = some ⟨1000000000000,0,0⟩ := by decide
example : WalletReservations.transition ⟨1000000000000,0,0⟩ (.request 1000000000000) = some ⟨0,1000000000000,0⟩ := by decide
example : WalletReservations.transition ⟨0,1000000000000,0⟩ (.settle 1000000000000) = some ⟨0,0,1000000000000⟩ := by decide
example : WalletReservations.transition ⟨1000000000000,0,0⟩ (.request 500000000000) = some ⟨500000000000,500000000000,0⟩ := by decide
example : WalletReservations.transition ⟨500000000000,500000000000,0⟩ .cancel = some ⟨1000000000000,0,0⟩ := by decide
example : WalletReservations.transition ⟨1000000000000,0,0⟩ (.request 1000000000000) = some ⟨0,1000000000000,0⟩ := by decide
example : WalletReservations.transition ⟨0,1000000000000,0⟩ (.settle 1000000000000) = some ⟨0,0,1000000000000⟩ := by decide
example : step ⟨1000,0,0⟩ ⟨500,0,2500,2500,0,0⟩ 0 0 0 25 true = some (⟨975,25,1⟩,⟨525,25,2500,2500,25,25⟩) := by decide
example : step ⟨1000,0,0⟩ ⟨525,25,2500,2500,25,25⟩ 1 1 0 40 true = some (⟨960,40,1⟩,⟨565,65,2500,2500,65,65⟩) := by decide
example : step ⟨960,40,1⟩ ⟨565,65,2500,2500,65,65⟩ 0 1 1 40 false = none := by decide
example : step ⟨975,25,1⟩ ⟨565,65,2500,2500,65,65⟩ 0 0 0 25 false = none := by decide
example : step ⟨960,40,1⟩ ⟨565,65,2500,2500,65,65⟩ 1 1 1 1 true = none := by decide
example : step ⟨975,25,1⟩ ⟨565,65,2500,2500,65,65⟩ 0 0 1 26 false = none := by decide
example : step ⟨975,25,1⟩ ⟨565,65,2500,2500,65,65⟩ 0 0 1 0 false = none := by decide
example : step ⟨975,25,1⟩ ⟨565,65,2500,2500,65,65⟩ 0 0 1 25 false = some (⟨1000,0,2⟩,⟨540,40,2500,2500,40,40⟩) := by decide
example : step ⟨960,40,1⟩ ⟨540,40,2500,2500,40,40⟩ 1 1 1 15 false = some (⟨975,25,2⟩,⟨525,25,2500,2500,25,25⟩) := by decide
example : step ⟨975,25,2⟩ ⟨525,25,2500,2500,25,25⟩ 1 1 2 25 false = some (⟨1000,0,3⟩,⟨500,0,2500,2500,0,0⟩) := by decide
example : step ⟨1000,0,2⟩ ⟨500,0,2500,2500,0,0⟩ 0 0 2 1001 true = none := by decide
example : step ⟨1000,0,2⟩ ⟨500,0,2500,1667,0,7⟩ 0 0 2 25 true = some (⟨975,25,3⟩,⟨525,25,2500,1667,16,23⟩) := by decide
example : step ⟨975,25,3⟩ ⟨525,25,2500,1667,16,23⟩ 0 0 3 24 false = some (⟨999,1,4⟩,⟨501,1,2500,1667,0,7⟩) := by decide
example : step ⟨999,1,4⟩ ⟨501,1,2500,1667,0,7⟩ 0 0 4 1 false = some (⟨1000,0,5⟩,⟨500,0,2500,1667,0,7⟩) := by decide
example : step ⟨1000,0,18446744073709551614⟩ ⟨500,0,2500,1667,0,7⟩ 0 0 18446744073709551614 25 true = some (⟨975,25,18446744073709551615⟩,⟨525,25,2500,1667,16,23⟩) := by decide
example : step ⟨975,25,18446744073709551615⟩ ⟨525,25,2500,1667,16,23⟩ 0 0 18446744073709551615 25 false = none := by decide
