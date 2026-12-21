export class User {
    id: number
    name: string
    isEnabled: boolean
    createdDate: Date
    nextPaymentDate: Date
    secretKey: string

    constructor(id: number, name: string, isEnabled: boolean, createdDate: Date, nextPaymentDate: Date, secretKey: string) {
        this.id = id;
        this.name = name;
        this.isEnabled = isEnabled;
        this.createdDate = createdDate;
        this.nextPaymentDate = nextPaymentDate;
        this.secretKey = secretKey;
    }
}