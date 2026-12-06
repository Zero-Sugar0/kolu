// The business the owner's agents speak for. One profile per owner, shared by
// every agent and every call. Pure, so the browser and tests can import it.
export type BusinessFacts = {
  address: string;
  description: string;
  hours: string;
  name: string;
  policies: string;
};

export const EMPTY_BUSINESS: BusinessFacts = {
  address: "",
  description: "",
  hours: "",
  name: "",
  policies: "",
};
