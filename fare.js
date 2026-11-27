function totalFare(fareCents, passengerCount) {
  if (!Number.isSafeInteger(fareCents) || fareCents < 0) {
    throw new RangeError("fareCents must be a nonnegative safe integer");
  }

  if (!Number.isSafeInteger(passengerCount) || passengerCount < 1) {
    throw new RangeError("passengerCount must be a positive safe integer");
  }

  const total = fareCents * passengerCount;
  if (!Number.isSafeInteger(total)) {
    throw new RangeError("Total fare exceeds the safe integer range");
  }

  return total;
}
module.exports = { totalFare };
