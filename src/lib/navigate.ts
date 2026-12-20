import { goto } from '$app/navigation';
import { writeFilters, type Dim, type Filters } from './filters';

export const go = (filters: Filters) => goto(writeFilters(filters), { reset: false });

export const drill = (filters: Filters, dim: Dim, value: string, sites?: number[]) =>
  go({ ...filters, sites: sites ?? filters.sites, dims: { ...filters.dims, [dim]: value } });
