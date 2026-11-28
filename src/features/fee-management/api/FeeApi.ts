import ApiService from '../../../services/ApiService';
import { 
  FeeRecord, 
  FeeBreakdown, 
  FeeTransaction 
} from '../Constants';

export const FeeApi = {
  getFees: async (): Promise<FeeRecord[]> => {
    const res = await ApiService.get<any>('/fees');
    if (Array.isArray(res)) return res;
    if (res && Array.isArray(res.data)) return res.data;
    if (res && Array.isArray(res.items)) return res.items;
    return [];
  },

  getFeeById: async (id: string): Promise<FeeRecord | undefined> => {
    return await ApiService.get<FeeRecord>(`/fees/${id}`);
  },

  processPayment: async (feeId: string, amount: number, method: string): Promise<FeeRecord> => {
    return await ApiService.post<FeeRecord>(`/fees/${feeId}/pay`, { amount, method });
  }
};

export default FeeApi;
